import { Response } from 'express';
import { AuthRequest } from '../../types/index.js';
import * as communitiesService from './communities.service.js';

export const createHandler = async (req: AuthRequest, res: Response) => {
  const result = await communitiesService.createCommunity(req.user!.id, req.body);
  res.status(201).json(result);
};

export const getMyCommunitiesHandler = async (req: AuthRequest, res: Response) => {
  const result = await communitiesService.getMyCommunities(req.user!.id);
  res.status(200).json(result);
};

export const getDetailHandler = async (req: AuthRequest, res: Response) => {
  const result = await communitiesService.getCommunityDetail(req.params.id as string, req.user!.id);
  res.status(200).json(result);
};

export const joinHandler = async (req: AuthRequest, res: Response) => {
  const result = await communitiesService.joinCommunity(req.params.id as string, req.user!.id);
  res.status(200).json(result);
};

export const leaveHandler = async (req: AuthRequest, res: Response) => {
  const result = await communitiesService.leaveCommunity(req.params.id as string, req.user!.id);
  res.status(200).json(result);
};

export const deleteHandler = async (req: AuthRequest, res: Response) => {
  const result = await communitiesService.deleteCommunity(req.params.id as string, req.user!.id);
  res.status(200).json(result);
};

export const createDeletionProposalHandler = async (req: AuthRequest, res: Response) => {
  const result = await communitiesService.createDeletionProposal(
    req.params.id as string,
    req.user!.id,
    req.body
  );
  res.status(result.deleted ? 200 : 201).json(result);
};

export const getActiveDeletionProposalHandler = async (req: AuthRequest, res: Response) => {
  const result = await communitiesService.getActiveDeletionProposal(
    req.params.id as string,
    req.user!.id
  );
  res.status(200).json(result);
};

export const voteDeletionProposalHandler = async (req: AuthRequest, res: Response) => {
  const result = await communitiesService.voteOnDeletionProposal(
    req.params.id as string,
    req.params.proposalId as string,
    req.user!.id,
    req.body.vote
  );
  res.status(200).json(result);
};

export const cancelDeletionProposalHandler = async (req: AuthRequest, res: Response) => {
  const result = await communitiesService.cancelDeletionProposal(
    req.params.id as string,
    req.params.proposalId as string,
    req.user!.id
  );
  res.status(200).json(result);
};
